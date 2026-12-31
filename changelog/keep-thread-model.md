### Upgrading

- This update moves every thread to its agent's default model one last time. If you picked another with `/model`, pick it again after the update.

### Changed

- When you change an agent's default model, threads where you picked one with `/model` keep it. Write `/model default` in a thread to go back to the agent's.

### Fixed

- The model you pick for a thread with `/model` is kept when the agent restarts or updates. It used to go back to the agent's default.
