import { getCurrentWindow } from "@tauri-apps/api/window";

export function addPresentationControls(container, resetToHarbor) {
  const appWindow = getCurrentWindow();
  const departure = document.createElement("button");
  departure.type = "button";
  departure.textContent = "Reset to dock";
  departure.addEventListener("click", resetToHarbor);

  const screen = document.createElement("button");
  screen.type = "button";
  screen.textContent = "Full screen";
  const status = document.createElement("p");
  status.className = "desktop-status";
  status.setAttribute("role", "status");

  screen.addEventListener("click", async () => {
    screen.disabled = true;
    status.textContent = "";
    try {
      const fullscreen = !(await appWindow.isFullscreen());
      await appWindow.setFullscreen(fullscreen);
      screen.textContent = fullscreen ? "Exit full screen" : "Full screen";
    } catch (error) {
      status.textContent = "Could not change full screen.";
      console.error(error);
    } finally {
      screen.disabled = false;
    }
  });

  container.prepend(departure, screen, status);
}
