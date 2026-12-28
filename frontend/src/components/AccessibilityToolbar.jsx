import { useState, useEffect, useRef } from "react";
import { useAccessibility } from "../context/AccessibilityContext";
import "../styles/AccessibilityToolbar.css";

export default function AccessibilityToolbar() {
    const [isOpen, setIsOpen] = useState(false);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [highlightWhileReading, setHighlightWhileReading] = useState(true);
    const [hoverToSpeak, setHoverToSpeak] = useState(false);

    const hoverTimer = useRef(null);
    const currentElement = useRef(null);
    const speechMode = useRef(null);

    const {
        settings,
        updateSetting,
        increaseFontSize,
        decreaseFontSize,
        resetSettings,
    } = useAccessibility();

    function removeHighlight() {
        if (currentElement.current) {
            currentElement.current.classList.remove(
                "accessibility-speaking-highlight"
            );

            currentElement.current = null;
        }
    }

    function stopReading() {
        window.speechSynthesis?.cancel();

        if (hoverTimer.current) {
            clearTimeout(hoverTimer.current);
            hoverTimer.current = null;
        }

        removeHighlight();
        speechMode.current = null;
        setIsSpeaking(false);
    }

    function speakElement(element, mode) {
        if (!("speechSynthesis" in window)) {
            return;
        }

        const text = element?.innerText?.trim();

        if (!text) {
            return;
        }

        window.speechSynthesis.cancel();
        removeHighlight();

        speechMode.current = mode;

        const speech = new SpeechSynthesisUtterance(text);

        speech.lang = "en-US";
        speech.rate = 1;
        speech.pitch = 1;

        speech.onstart = () => {
            setIsSpeaking(true);

            if (highlightWhileReading) {
                element.classList.add(
                    "accessibility-speaking-highlight"
                );

                currentElement.current = element;
            }
        };

        speech.onend = () => {
            if (speechMode.current === mode) {
                removeHighlight();
                speechMode.current = null;
                setIsSpeaking(false);
            }
        };

        speech.onerror = () => {
            if (speechMode.current === mode) {
                removeHighlight();
                speechMode.current = null;
                setIsSpeaking(false);
            }
        };

        window.speechSynthesis.speak(speech);
    }

    function handleReadPage() {
        if (!("speechSynthesis" in window)) {
            alert(
                "Text-to-speech is not supported by your browser."
            );
            return;
        }

        if (isSpeaking) {
            stopReading();
            return;
        }

        const main = document.querySelector("main") || document.body;

        const elements = main.querySelectorAll(
            "h1, h2, h3, h4, p, li, label, button, td, th, summary"
        );

        const readableElements = Array.from(elements).filter(
            (element) => {
                const text = element.innerText?.trim();

                if (!text) {
                    return false;
                }

                if (element.closest(".accessibility-container")) {
                    return false;
                }

                if (
                    element.closest("li") &&
                    element.tagName === "P"
                ) {
                    return false;
                }

                return true;
            }
        );

        if (readableElements.length === 0) {
            alert("No readable text found on this page.");
            return;
        }

        window.speechSynthesis.cancel();
        removeHighlight();

        speechMode.current = "page";

        let currentIndex = 0;

        function speakNext() {
            if (speechMode.current !== "page") {
                return;
            }

            if (currentIndex >= readableElements.length) {
                removeHighlight();
                speechMode.current = null;
                setIsSpeaking(false);
                return;
            }

            const element = readableElements[currentIndex];
            const text = element.innerText.trim();

            const speech = new SpeechSynthesisUtterance(text);

            speech.lang = "en-US";
            speech.rate = 1;
            speech.pitch = 1;

            speech.onstart = () => {
                setIsSpeaking(true);
                removeHighlight();

                if (highlightWhileReading) {
                    element.classList.add(
                        "accessibility-speaking-highlight"
                    );

                    currentElement.current = element;
                }
            };

            speech.onend = () => {
                if (speechMode.current !== "page") {
                    return;
                }

                removeHighlight();

                currentIndex = currentIndex + 1;
                speakNext();
            };

            speech.onerror = () => {
                if (speechMode.current !== "page") {
                    return;
                }

                removeHighlight();

                currentIndex = currentIndex + 1;
                speakNext();
            };

            window.speechSynthesis.speak(speech);
        }

        speakNext();
    }

    function handleMouseOver(event) {
        if (!hoverToSpeak) {
            return;
        }

        const element = event.target.closest(
            "h1, h2, h3, h4, p, li, label, td, th, summary"
        );

        if (!element) {
            return;
        }

        if (element.closest(".accessibility-container")) {
            return;
        }

        if (
            element.closest("li") &&
            element.tagName === "P"
        ) {
            return;
        }

        if (element === currentElement.current) {
            return;
        }

        if (hoverTimer.current) {
            clearTimeout(hoverTimer.current);
        }

        hoverTimer.current = setTimeout(() => {
            if (!hoverToSpeak) {
                return;
            }

            speakElement(element, "hover");
        }, 500);
    }

    function handleMouseOut(event) {
        if (!hoverToSpeak) {
            return;
        }

        const element = event.target.closest(
            "h1, h2, h3, h4, p, li, label, td, th, summary"
        );

        if (!element || element.contains(event.relatedTarget)) {
            return;
        }

        if (hoverTimer.current) {
            clearTimeout(hoverTimer.current);
            hoverTimer.current = null;
        }

        if (
            currentElement.current === element &&
            speechMode.current === "hover"
        ) {
            stopReading();
        }
    }

    useEffect(() => {
        if (!hoverToSpeak) {
            return;
        }

        document.addEventListener("mouseover", handleMouseOver);
        document.addEventListener("mouseout", handleMouseOut);

        return () => {
            document.removeEventListener("mouseover", handleMouseOver);
            document.removeEventListener("mouseout", handleMouseOut);

            if (hoverTimer.current) {
                clearTimeout(hoverTimer.current);
            }
        };
    }, [hoverToSpeak, highlightWhileReading]);

    useEffect(() => {
        return () => {
            window.speechSynthesis?.cancel();

            if (hoverTimer.current) {
                clearTimeout(hoverTimer.current);
            }

            removeHighlight();
        };
    }, []);

    function toggleReadingRuler() {
        updateSetting(
            "readingRuler",
            !settings.readingRuler
        );
    }

    return (
        <div className="accessibility-container">

            <button
                className="accessibility-toggle"
                onClick={() => setIsOpen(!isOpen)}
                aria-label="Open accessibility settings"
                aria-expanded={isOpen}
                title="Accessibility Settings"
            >
                <span className="accessibility-icon" aria-hidden="true">
                    ♿
                </span>

                <span>Accessibility</span>
            </button>

            {isOpen && (
                <div
                    className="accessibility-panel"
                    role="dialog"
                    aria-label="Accessibility settings"
                >
                    <div className="accessibility-panel-header">
                        <div>
                            <h3>Accessibility</h3>
                            <p>Customize your experience</p>
                        </div>

                        <button
                            className="accessibility-close"
                            onClick={() => setIsOpen(false)}
                            aria-label="Close accessibility settings"
                        >
                            ×
                        </button>
                    </div>

                    {/* Text Size */}

                    <div className="accessibility-section">
                        <h4>Text Size</h4>

                        <div className="accessibility-button-group">
                            <button onClick={decreaseFontSize}>
                                A−
                            </button>

                            <span>{settings.fontSize}%</span>

                            <button onClick={increaseFontSize}>
                                A+
                            </button>
                        </div>
                    </div>

                    {/* Visual Adjustments */}

                    <div className="accessibility-section">
                        <h4>Visual Adjustments</h4>

                        <label className="accessibility-option">
                            <span>Color Adjustment</span>

                            <select
                                className="accessibility-inline-select"
                                value={settings.colorMode}
                                onChange={(event) =>
                                    updateSetting(
                                        "colorMode",
                                        event.target.value
                                    )
                                }
                            >
                                <option value="normal">Normal</option>
                                <option value="dark">Dark</option>
                                <option value="light">Light</option>
                                <option value="invert">Invert</option>
                            </select>
                        </label>

                        <label className="accessibility-option">
                            <span>Highlight Links</span>

                            <input
                                type="checkbox"
                                checked={settings.highlightLinks}
                                onChange={(event) =>
                                    updateSetting(
                                        "highlightLinks",
                                        event.target.checked
                                    )
                                }
                            />
                        </label>

                        <label className="accessibility-option">
                            <span>Grayscale</span>

                            <input
                                type="checkbox"
                                checked={settings.grayscale}
                                onChange={(event) =>
                                    updateSetting(
                                        "grayscale",
                                        event.target.checked
                                    )
                                }
                            />
                        </label>

                        <label className="accessibility-option">
                            <span>Large Cursor</span>

                            <input
                                type="checkbox"
                                checked={settings.largeCursor}
                                onChange={(event) =>
                                    updateSetting(
                                        "largeCursor",
                                        event.target.checked
                                    )
                                }
                            />
                        </label>

                        <label className="accessibility-option">
                            <span>Screen Mask</span>

                            <input
                                type="checkbox"
                                checked={settings.screenMask}
                                onChange={(event) =>
                                    updateSetting(
                                        "screenMask",
                                        event.target.checked
                                    )
                                }
                            />
                        </label>
                    </div>

                    {/* Display Settings */}

                    <div className="accessibility-section">
                        <h4>Display Settings</h4>

                        <label className="accessibility-option">
                            <span>High Contrast</span>

                            <input
                                type="checkbox"
                                checked={settings.highContrast}
                                onChange={(event) =>
                                    updateSetting(
                                        "highContrast",
                                        event.target.checked
                                    )
                                }
                            />
                        </label>

                        {/* Font Style Dropdown */}

                        <label className="accessibility-font-option">
                            <span>Font Style</span>

                            <select
                                className="accessibility-select"
                                value={settings.fontFamily}
                                onChange={(event) =>
                                    updateSetting(
                                        "fontFamily",
                                        event.target.value
                                    )
                                }
                            >
                                <option value="default">
                                    Default
                                </option>

                                <option value="arial">
                                    Arial
                                </option>

                                <option value="verdana">
                                    Verdana
                                </option>

                                <option value="openDyslexic">
                                    OpenDyslexic
                                </option>

                                <option value="georgia">
                                    Georgia
                                </option>

                                <option value="tahoma">
                                    Tahoma
                                </option>

                                <option value="trebuchet">
                                    Trebuchet MS
                                </option>
                            </select>
                        </label>

                        <label className="accessibility-option">
                            <span>Increase Text Spacing</span>

                            <input
                                type="checkbox"
                                checked={settings.textSpacing}
                                onChange={(event) =>
                                    updateSetting(
                                        "textSpacing",
                                        event.target.checked
                                    )
                                }
                            />
                        </label>

                        <label className="accessibility-option">
                            <span>Reading Ruler</span>

                            <input
                                type="checkbox"
                                checked={settings.readingRuler}
                                onChange={toggleReadingRuler}
                            />
                        </label>

                        <label className="accessibility-option">
                            <span>Reduce Motion</span>

                            <input
                                type="checkbox"
                                checked={settings.reduceMotion}
                                onChange={(event) =>
                                    updateSetting(
                                        "reduceMotion",
                                        event.target.checked
                                    )
                                }
                            />
                        </label>
                    </div>

                    {/* Audio Assistance */}

                    <div className="accessibility-section">
                        <h4>Audio Assistance</h4>

                        <label className="accessibility-option">
                            <span>Highlight While Reading</span>

                            <input
                                type="checkbox"
                                checked={highlightWhileReading}
                                onChange={(event) =>
                                    setHighlightWhileReading(
                                        event.target.checked
                                    )
                                }
                            />
                        </label>

                        <label className="accessibility-option">
                            <span>Hover to Speak</span>

                            <input
                                type="checkbox"
                                checked={hoverToSpeak}
                                onChange={(event) =>
                                    setHoverToSpeak(
                                        event.target.checked
                                    )
                                }
                            />
                        </label>

                        <button
                            className="accessibility-audio-button"
                            onClick={handleReadPage}
                        >
                            <span aria-hidden="true">
                                {isSpeaking ? "⏹" : "🔊"}
                            </span>

                            {isSpeaking
                                ? " Stop Reading"
                                : " Read Page Aloud"}
                        </button>
                    </div>

                    {/* Reset */}

                    <div className="accessibility-footer">
                        <button
                            className="accessibility-reset"
                            onClick={() => {
                                stopReading();
                                setHighlightWhileReading(true);
                                setHoverToSpeak(false);
                                resetSettings();
                            }}
                        >
                            Reset All Settings
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}