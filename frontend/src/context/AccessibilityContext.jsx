import { MotionConfig } from "framer-motion";
import {
    createContext,
    useContext,
    useEffect,
    useLayoutEffect,
    useState,
} from "react";

const AccessibilityContext = createContext(null);

const defaultSettings = {
    fontSize: 110,
    fontFamily: "default",
    highContrast: false,
    textSpacing: false,
    readingRuler: false,
    reduceMotion: false,
    highlightLinks: false,
    grayscale: false,
    largeCursor: false,
    screenMask: false,
    colorMode: "normal",
};

const fontFamilies = {
    default: "inherit",
    arial: "Arial, sans-serif",
    verdana: "Verdana, sans-serif",
    openDyslexic: '"OpenDyslexic", Arial, sans-serif',
    georgia: "Georgia, serif",
    tahoma: "Tahoma, sans-serif",
    trebuchet: '"Trebuchet MS", sans-serif',
};

function readSavedSettings() {
    try {
        const savedSettings = localStorage.getItem("accessibilitySettings");

        if (savedSettings) {
            const parsedSettings = JSON.parse(savedSettings);

            const {
                language,
                dyslexiaFont,
                ...settingsWithoutOldOptions
            } = parsedSettings;

            const updatedSettings = {
                ...defaultSettings,
                ...settingsWithoutOldOptions,
            };

            // Migrate the previous dyslexia font setting
            if (!parsedSettings.fontFamily && dyslexiaFont) {
                updatedSettings.fontFamily = "arial";
            }

            return updatedSettings;
        }
    } catch (error) {
        console.error("Accessibility settings error:", error);
    }

    return { ...defaultSettings };
}

export function AccessibilityProvider({ children }) {
    const [settings, setSettings] = useState(readSavedSettings);
    const [mousePosition, setMousePosition] = useState({
        x: 0,
        y: 0,
    });

    useLayoutEffect(() => {
        const root = document.documentElement;
        const body = document.body;

        root.style.setProperty(
            "--accessibility-scale",
            settings.fontSize / 100
        );

        root.style.setProperty(
            "--accessibility-font-family",
            fontFamilies[settings.fontFamily] || "inherit"
        );

        root.classList.toggle(
            "accessibility-font-scaled",
            settings.fontSize !== 100
        );

        body.classList.toggle(
            "accessibility-custom-font",
            settings.fontFamily !== "default"
        );

        body.classList.toggle(
            "accessibility-high-contrast",
            settings.highContrast
        );

        body.classList.toggle(
            "accessibility-text-spacing",
            settings.textSpacing
        );

        body.classList.toggle(
            "accessibility-reduce-motion",
            settings.reduceMotion
        );

        body.classList.toggle(
            "accessibility-highlight-links",
            settings.highlightLinks
        );

        body.classList.toggle(
            "accessibility-grayscale",
            settings.grayscale
        );

        body.classList.toggle(
            "accessibility-large-cursor",
            settings.largeCursor
        );

        body.classList.toggle(
            "accessibility-color-invert",
            settings.colorMode === "invert"
        );

        body.classList.toggle(
            "accessibility-color-dark",
            settings.colorMode === "dark"
        );

        body.classList.toggle(
            "accessibility-color-light",
            settings.colorMode === "light"
        );
    }, [settings]);

    useEffect(() => {
        try {
            localStorage.setItem(
                "accessibilitySettings",
                JSON.stringify(settings)
            );
        } catch (error) {
            console.error(
                "Could not save accessibility settings:",
                error
            );
        }
    }, [settings]);

    useEffect(() => {
        if (!settings.readingRuler && !settings.screenMask) {
            return undefined;
        }

        function handlePointerMove(event) {
            setMousePosition({
                x: event.clientX,
                y: event.clientY,
            });
        }

        window.addEventListener(
            "pointermove",
            handlePointerMove,
            { passive: true }
        );

        return () => {
            window.removeEventListener(
                "pointermove",
                handlePointerMove
            );
        };
    }, [settings.readingRuler, settings.screenMask]);

    function updateSetting(name, value) {
        setSettings((previous) => ({
            ...previous,
            [name]: value,
        }));
    }

    function increaseFontSize() {
        setSettings((previous) => ({
            ...previous,
            fontSize: Math.min(previous.fontSize + 10, 150),
        }));
    }

    function decreaseFontSize() {
        setSettings((previous) => ({
            ...previous,
            fontSize: Math.max(previous.fontSize - 10, 80),
        }));
    }

    function resetSettings() {
        setSettings({ ...defaultSettings });
        setMousePosition({ x: 0, y: 0 });
    }

    return (
        <MotionConfig
            reducedMotion={
                settings.reduceMotion ? "always" : "user"
            }
            transition={
                settings.reduceMotion
                    ? { duration: 0 }
                    : undefined
            }
        >
            <AccessibilityContext.Provider
                value={{
                    settings,
                    updateSetting,
                    increaseFontSize,
                    decreaseFontSize,
                    resetSettings,
                    mousePosition,
                }}
            >
                {children}

                {settings.readingRuler && (
                    <div
                        className="accessibility-reading-ruler"
                        style={{
                            top: `${mousePosition.y}px`,
                        }}
                        aria-hidden="true"
                    />
                )}

                {settings.screenMask && (
                    <div
                        className="accessibility-screen-mask"
                        style={{
                            "--mask-x": `${mousePosition.x}px`,
                            "--mask-y": `${mousePosition.y}px`,
                        }}
                        aria-hidden="true"
                    />
                )}
            </AccessibilityContext.Provider>
        </MotionConfig>
    );
}

export function useAccessibility() {
    const context = useContext(AccessibilityContext);

    if (!context) {
        throw new Error(
            "useAccessibility must be used inside AccessibilityProvider"
        );
    }

    return context;
}