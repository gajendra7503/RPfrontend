interface Props {
    isOpen: boolean;
  
    onClose: () => void;
  
    title: string;
  
    children: React.ReactNode;
  }
  
  
  const Modal = ({
    isOpen,
    onClose,
    title,
    children,
  }: Props) => {
  
    if (!isOpen) return null;
  
    return (
      <div
        className="
          fixed
          inset-0
          bg-black/50
          flex
          justify-center
          items-center
          z-50
        "
      >
  
        <div
          className="
            bg-white
            rounded-xl
            p-6
            w-[500px]
          "
        >
  
          <div
            className="
              flex
              justify-between
              items-center
              mb-4
            "
          >
  
            <h2 className="text-2xl font-bold">
              {title}
            </h2>
  
            <button
              onClick={onClose}
              className="text-xl"
            >
              ×
            </button>
  
          </div>
  
          {children}
  
        </div>
  
      </div>
    );
  };
  
  export default Modal;