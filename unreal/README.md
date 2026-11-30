# Fjäll City · Unreal Engine prototype

This UE5 C++ project is a native prototype of **The First GX-100**. Its factory test bay is assembled from engine meshes so the project has no external content dependencies. The building and character geometry are placeholders.

Open `FjallCity/FjallCity.uproject` in Unreal Engine 5.7 with a supported C++ toolchain and build the editor target. Play in a new editor window, or launch **Standalone Game** to load the project’s configured starting map. The factory game mode generates the test bay when play starts.

Walk to the marked calibration desk and press **F** as the sweep enters the amber band. Lock three cycles, move to the jig, then use **Q / E** to align the sample and **F** to check the fit. Carry the case to dispatch on foot. **WASD** moves, the mouse looks around, **Shift** sprints, and **R** restarts the job. Sprinting with cargo damages it and can fail the run.

The native score accounts for missed calibrations, rejected fits, transport damage and elapsed time. Browser trials live in the repository’s web application.
