interface Props {
  children: React.ReactNode;
  className?: string;
  title?: string;
}

const Card = ({
  children,
  className = "",
  title,
}: Props) => {

  return (
    <div
      className={`
        bg-white
        rounded-xl
        border
        border-gray-100
        shadow-sm
        p-6
        ${className}
      `}
    >
      {
        title && (
          <h3 className="text-base font-semibold text-gray-800 mb-4">
            {title}
          </h3>
        )
      }
      {children}
    </div>
  );
};

export default Card;