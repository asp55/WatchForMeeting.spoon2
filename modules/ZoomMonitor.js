// WatchForMeeting/modules/ZoomMonitor.js
// Monitors the Zoom desktop app.

const Monitor = require("./Monitor.js");

const ZOOM_APP_NAME = "Zoom";

// Mute/video/share changes fire no window events, so poll while in a meeting.
const POLL_SECONDS = 0.5;

function hasMenuItem(app, name) {
    return !!app.findMenuItemByPath(["Meeting", name]);
}

class ZoomMonitor extends Monitor {
    #zoom = null;
    #running = false;
    #windowFilter = hs.windowfilter.create([ZOOM_APP_NAME]);
    #pollTimer = null;

    constructor() {
        super({ name: "ZoomMonitor", appName: "zoom" });
    }

    // Read-only hs.application for Zoom, or null if Zoom isn't running.
    get zoom() {
        return this.#zoom;
    }

    #readState() {
        this.#zoom = hs.application.matchingName(ZOOM_APP_NAME) || null;
        const zoom = this.#zoom;
        if (!zoom || !zoom.findMenuItemByPath(["Meeting"])) return null;

        return {
            micOpen: !hasMenuItem(zoom, "Unmute audio"),
            videoOn: !hasMenuItem(zoom, "Start video"),
            sharing: !hasMenuItem(zoom, "Start share"),
        };
    }

    // Stable bound reference so the same function is used for on() and off().
    #check = ()=>{
        let next;
        try {
            next = this.#readState();
        } catch (e) {
            this.logger.warn("Failed to read Zoom state:", e);
            return;
        }
        this.setMeetingState(next);
        this.#syncPoll(next !== null);
    }

    // Poll only while in a meeting; window events detect meeting start/end.
    #syncPoll(inMeeting) {
        if (inMeeting && !this.#pollTimer) {
            this.#pollTimer = hs.timer.doEvery(POLL_SECONDS, this.#check);
        } else if (!inMeeting && this.#pollTimer) {
            this.#pollTimer.stop();
            this.#pollTimer = null;
        }
    }

    start() {
        if(hs.permissions.checkAccessibility()) {

            this.logger.debug(`start()${this.#running ? " - skipping" : " - starting"}`);
            if (!this.#running) {
                this.#running = true;
                this.#windowFilter.on("windowCreated", this.#check);
                this.#windowFilter.on("windowDestroyed", this.#check);
                this.#check();
            }
        }
        else {
            this.logger.error("Accessibility permissions is required. Requesting it. Approve and try starting again.");
            hs.permissions.requestAccessibility()
        }
        return this;
    }

    stop() {
        this.logger.debug("stop()");
        this.#running = false;
        this.#windowFilter.off("windowCreated", this.#check);
        this.#windowFilter.off("windowDestroyed", this.#check);
        this.#zoom = null;
        this.#syncPoll(false);
        this.clearState();
        return this;
    }
}

module.exports = new ZoomMonitor();
