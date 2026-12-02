// WatchForMeeting/modules/ZoomMonitor.js
// Monitors the Zoom desktop app.
//
// While in a meeting Zoom has a "Meeting" menu, which doesn't exist while not in a meeting.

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
        if (!zoom || !zoom.findMenuItemByPath["Meeting"]) return null;

        return {
            micOpen: !hasMenuItem(zoom, "Unmute audio"),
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
