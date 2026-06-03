import type {
  ButtonHTMLAttributes,
} from "react";


interface Props
  extends ButtonHTMLAttributes<HTMLButtonElement> {

  children: React.ReactNode;

  variant?:
    | "primary"
    | "danger"
    | "success"
    | "outline"
    | "ghost";
}


const Button = ({
  children,
  variant = "primary",
  className = "",
  ...props
}: Props) => {

  const baseClasses = `
    inline-flex
    items-center
    justify-center
    gap-2
    px-4
    py-2
    rounded-lg
    text-sm
    font-semibold
    transition-all
    duration-150
    cursor-pointer
    disabled:opacity-50
    disabled:cursor-not-allowed
  `;

  const variants = {
    primary:
      "bg-primary hover:bg-primary-hover text-white shadow-sm hover:shadow",

    danger:
      "bg-red-500 hover:bg-red-600 text-white shadow-sm",

    success:
      "bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm",

    outline:
      "border border-primary text-primary hover:bg-primary-light bg-transparent",

    ghost:
      "text-gray-600 hover:bg-gray-100 hover:text-gray-900 bg-transparent",
  };


  return (
    <button
      className={`
        ${baseClasses}
        ${variants[variant]}
        ${className}
      `}
      {...props}
    >
      {children}
    </button>
  );
};

export default Button;