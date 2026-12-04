import { KeyboardCode, KeyboardSensor } from "@dnd-kit/core";
import type { KeyboardSensorProps } from "@dnd-kit/core";

export class ChartKeyboardSensor {
  static activators = KeyboardSensor.activators;
  readonly autoScrollEnabled = false;

  constructor({
    event,
    activeNode,
    active,
    context,
    options,
    onStart,
    onMove,
    onEnd,
    onCancel,
  }: KeyboardSensorProps) {
    const document = (event.target as HTMLElement).ownerDocument;
    const window = document.defaultView;
    let origin: { x: number; y: number } | undefined;

    const detach = () => {
      document.removeEventListener("keydown", handleKey);
      document.removeEventListener("visibilitychange", cancel);
      window?.removeEventListener("resize", cancel);
    };
    const cancel = () => {
      detach();
      onCancel();
      requestAnimationFrame(() => {
        const handle =
          activeNode.activatorNode.current ?? activeNode.node.current;
        handle?.scrollIntoView({ block: "nearest", inline: "nearest" });
      });
    };
    const handleKey = (key: KeyboardEvent) => {
      // The event that activated this sensor is still bubbling to the document.
      if (key === event) return;
      switch (key.code) {
        case KeyboardCode.Space:
        case KeyboardCode.Enter:
        case KeyboardCode.Tab:
          key.preventDefault();
          if (key.repeat) return;
          detach();
          onEnd();
          return;
        case KeyboardCode.Esc:
          key.preventDefault();
          cancel();
          return;
      }
      const rect = context.current.collisionRect;
      if (!rect) return;
      const current = { x: rect.left, y: rect.top };
      origin ??= current;
      const target = options.coordinateGetter?.(key, {
        active,
        context: context.current,
        currentCoordinates: current,
      });
      if (target) onMove({ x: target.x - origin.x, y: target.y - origin.y });
    };

    activeNode.node.current?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
    onStart({ x: 0, y: 0 });
    document.addEventListener("keydown", handleKey);
    document.addEventListener("visibilitychange", cancel);
    window?.addEventListener("resize", cancel);
  }
}
