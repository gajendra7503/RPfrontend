import type {
  InputHTMLAttributes,
} from "react";


interface Props
  extends InputHTMLAttributes<HTMLInputElement> {

  label?: string;
  error?: string;
}


const Input = ({
  label,
  error,
  className = "",
  ...props
}: Props) => {

  return (
    <div className="flex flex-col gap-1">

      {
        label && (
          <label className="text-sm font-medium text-gray-700">
            {label}
          </label>
        )
      }

      <input
        className={`
          w-full
          border
          border-gray-200
          bg-gray-50
          px-3
          py-2.5
          rounded-lg
          text-sm
          text-gray-800
          outline-none
          transition-all
          placeholder:text-gray-400
          focus:border-primary
          focus:bg-white
          focus:ring-2
          focus:ring-primary/20
          disabled:opacity-50
          disabled:cursor-not-allowed
          ${error ? "border-red-400 focus:ring-red-200" : ""}
          ${className}
        `}
        {...props}
      />

      {
        error && (
          <p className="text-xs text-red-500 mt-0.5">
            {error}
          </p>
        )
      }

    </div>
  );
};

export default Input;