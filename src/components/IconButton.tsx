import {
  ComponentPropsWithoutRef,
  ComponentType,
  ForwardedRef,
  forwardRef,
} from "react";
import classNames from "../utils/classNames";
import { Button, ButtonProps } from "react-aria-components";

type Props = {
  icon: ComponentType<ComponentPropsWithoutRef<"svg">>;
  label: string;
  className?: string;
  iconClassName?: string;
  disabled?: boolean;
  onClick?: ButtonProps["onPress"];
} & ButtonProps;

const IconButton = forwardRef(function IconButton(
  {
    icon: Icon,
    label,
    className,
    iconClassName,
    disabled,
    onClick,
    ...props
  }: Props,
  ref: ForwardedRef<HTMLButtonElement>
) {
  return (
    <Button
      aria-label={label}
      className={classNames(
        "ui-button peer flex min-h-8 min-w-8 items-center justify-center gap-2 p-1.5",
        className
      )}
      isDisabled={disabled}
      ref={ref}
      onPress={onClick}
      {...props}
    >
      <Icon
        className={classNames(
          "h-4 w-4 select-none pointer-events-none",
          iconClassName
        )}
      />
    </Button>
  );
});

export default IconButton;
