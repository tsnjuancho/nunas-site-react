import Swal from "sweetalert2";

export const showSuccess = (title) => {
    return Swal.fire({
        icon: "success",
        title,
        timer: 1500,
        showConfirmButton: false,
    });
};

export const showError = (error, message) => {
    return Swal.fire({
        icon: "error",
        title: "Error",
        text: message ?? error?.message ?? String(error),
        confirmButtonColor: "#623217",
    });
};

export const showToast = (title) => {
    return Swal.fire({
        toast: true,
        position: "bottom",
        icon: "success",
        title,
        timer: 1800,
        showConfirmButton: false,
    });
};

export const confirmDelete = (name) => {
    return Swal.fire({
        icon: "warning",
        title: "¿Eliminar?",
        text: `Se eliminará "${name}". Esta acción no se puede deshacer.`,
        showCancelButton: true,
        confirmButtonText: "Eliminar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#b3412f",
    });
};
