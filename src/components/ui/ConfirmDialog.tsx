import Modal from "./Modal";

import Button from "./Button";


interface Props {
  isOpen: boolean;

  title: string;

  message: string;

  onConfirm: () => void;

  onClose: () => void;
}


const ConfirmDialog = ({
  isOpen,
  title,
  message,
  onConfirm,
  onClose,
}: Props) => {

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
    >

      <p className="mb-6">
        {message}
      </p>


      <div className="flex gap-4 justify-end">

        <Button
          variant="danger"
          onClick={onConfirm}
        >
          Confirm
        </Button>

        <Button
          onClick={onClose}
        >
          Cancel
        </Button>

      </div>

    </Modal>
  );
};

export default ConfirmDialog;