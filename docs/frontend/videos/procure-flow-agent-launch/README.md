# SAP ProcureFlow Agent Launch Film

This HyperFrames project contains a 1920x1080 external-launch style video introducing the SAP Agent Platform and the SAP ProcureFlow Agent.

## Narrative

The film explains the user-side journey from procurement request to payment proposal/status:

1. SAP Agent Platform and ProcureFlow positioning.
2. User creates a procurement request through AI conversation.
3. AI extracts fields and prepares a structured PR draft.
4. PR and PO move through lower-risk automation.
5. GR and IV pause at human checkpoints.
6. Payment is proposal/status tracking, not direct execution.
7. The platform pattern can expand to Inventory, Finance, and Master Data Agents.

## Files

```text
DESIGN.md
index.html
hyperframes.json
package.json
README.md
```

The video uses the SAP image from:

```text
assets/sap-logo.png
```

The source image was copied from `docs/pic_src/icons8-sap-48.png` so the HyperFrames renderer can load it inside the video project boundary.

The background music is generated inside the project with FFmpeg, without external stock audio:

```text
assets/bgm-procure-flow-tech.mp3
```

It is mixed into `index.html` as a separate HyperFrames audio track for a warm enterprise technology launch feel. The current source is intentionally louder than the first draft so it remains audible after HyperFrames mixing and normal laptop playback.

## Preview

```bash
cd docs/frontend/videos/procure-flow-agent-launch
npm run dev
```

Open the HyperFrames Studio URL shown by the command.

## Validate

```bash
cd docs/frontend/videos/procure-flow-agent-launch
npm run check
```

## Render

Rendering requires FFmpeg on the local machine.

On macOS:

```bash
brew install ffmpeg
```

Then run:

```bash
cd docs/frontend/videos/procure-flow-agent-launch
npm run render
```

For a faster review render:

```bash
cd docs/frontend/videos/procure-flow-agent-launch
npx hyperframes render --quality draft --output renders/procure-flow-agent-launch-draft.mp4
```

After rendering, confirm the video and audio streams:

```bash
ffprobe -v error -show_entries format=duration -show_streams renders/procure-flow-agent-launch-draft.mp4
```
