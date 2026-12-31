## Priority

P1

## Reproduction

1. Open the production preview.
2. Start Countryside Endless Adventure.
3. Drive until a camera-side tree sits between the camera and the vehicle.

## Expected

The vehicle and upcoming terrain stay readable. Decorations must not hide the vehicle.

## Actual

During a live V8 baseline drive, a large cone tree filled the foreground and hid most of the Trail Jeep. Screenshot: `docs/testing/v8-before/v8-before-drive-occlusion-1280.png`. Distance was about 564 m.

## Root cause hypothesis

`WorldView.buildDecorations` places camera-side trees at about z=3.45–3.9. The follow camera sits at z=10.4 and looks toward z=0, so those trees occupy the camera-to-vehicle line of sight.

## Affected components

- `src/game/rendering/worldView.ts`
- `src/game/rendering/camera.ts`
