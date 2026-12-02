// WatchForMeeting/modules/ZoomMonitor.js
// Monitors the Zoom desktop app.
//
// While in a meeting Zoom shows either
// "Mute audio" or "Unmute audio" in that menu; neither exists outside a meeting.

const Monitor = require("./Monitor.js");

const ZOOM_APP_NAME = "Zoom";

function hasMenuItem(app, name) {
    return !!app.findMenuItemByPath(["Meeting", name]);
}

class ZoomMonitor extends Monitor {
    #zoom = null;
    #running = false;
    #windowFilter = hs.windowfilter.create([ZOOM_APP_NAME]);
    // Stable bound reference so the same function is used for on() and off().
    #onWindowEvent = () => this.#check();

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
        if (!zoom) return null;

        const hasMute = hasMenuItem(zoom, "Mute audio");
        const hasUnmute = hasMenuItem(zoom, "Unmute audio");
        if (!hasMute && !hasUnmute) return null; // not in a meeting

        return {
            micOpen: !hasUnmute,
            videoOn: !hasMenuItem(zoom, "Start video"),
            sharing: !hasMenuItem(zoom, "Start share"),
        };
    }

    #check() {
        let next;
        try {
            next = this.#readState();
        } catch (e) {
            this.logger.warn("Failed to read Zoom state:", e);
            return;
        }
        this.setMeetingState(next);
    }

    start() {
        if(hs.permissions.checkAccessibility()) {

            this.logger.debug(`start()${this.#running ? " - skipping" : " - starting"}`);
            if (!this.#running) {
                this.#running = true;
                this.#windowFilter.on("windowCreated", this.#onWindowEvent);
                this.#windowFilter.on("windowDestroyed", this.#onWindowEvent);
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
        this.#windowFilter.off("windowCreated", this.#onWindowEvent);
        this.#windowFilter.off("windowDestroyed", this.#onWindowEvent);
        this.#zoom = null;
        this.clearState();
        return this;
    }
}

module.exports = new ZoomMonitor();
