import {
  ComponentPropsWithoutRef,
  ComponentType,
  ForwardedRef,
  forwardRef,
  ReactNode,
} from "react";
import classNames from "../utils/classNames";
import { ButtonProps, Button as RacButton } from "react-aria-components";

type Props = {
  variant?: "default" | "primary";
  hideLabelOnMobile?: boolean;
  icon?: ComponentType<ComponentPropsWithoutRef<"svg">>;
  children: ReactNode;
  onClick?: () => void;
} & Omit<ButtonProps, "children">;

const Button = forwardRef(function Button(
  {
    hideLabelOnMobile,
    className,
    icon: Icon,
    onClick,
    variant = "default",
    ...props
  }: Props,
  ref: ForwardedRef<HTMLButtonElement>,
) {
  return (
    <RacButton
      type="button"
      className={classNames(
        "ui-button flex min-h-8 items-center justify-center gap-1.5",
        variant === "primary" && "ui-button-primary",
        hideLabelOnMobile ? "p-1.5 md:px-2.5 md:py-1.5" : "px-2.5 py-1.5",
        className,
      )}
      ref={ref}
      onPress={onClick}
      {...props}
    >
      {Icon ? <Icon className="h-4 w-4" /> : null}
      <span
        className={classNames(
          "text-xs",
          hideLabelOnMobile && "hidden md:inline",
        )}
      >
        {props.children}
      </span>
    </RacButton>
  );
});

export default Button;
