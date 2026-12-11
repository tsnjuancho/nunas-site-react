export function authErrorMessage(error) {
  switch (error?.code) {
    case "auth/invalid-credential":
    case "auth/invalid-login-credentials":
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-email":
      return "Correo o contraseña incorrectos.";
    case "auth/email-already-in-use":
      return "Ese correo ya tiene una cuenta. Escoge Iniciar sesión para aceptar la invitación.";
    case "auth/weak-password":
    case "auth/password-does-not-meet-requirements":
      return "La contraseña no cumple los requisitos de seguridad del proyecto.";
    case "auth/network-request-failed":
      return "No fue posible conectar. Revisa tu conexión e intenta nuevamente.";
    case "auth/too-many-requests":
      return "Hubo demasiados intentos. Espera unos minutos antes de volver a ingresar.";
    case "auth/user-disabled":
      return "Esta cuenta está deshabilitada. Contacta a la administración.";
    case "auth/operation-not-allowed":
    case "auth/configuration-not-found":
    case "auth/invalid-api-key":
    case "auth/api-key-not-valid.-please-pass-a-valid-api-key.":
    case "auth/app-not-authorized":
    case "auth/unauthorized-domain":
      return "El acceso no está disponible por un problema de configuración. Contacta a la administración.";
    default:
      return "No fue posible iniciar sesión. Intenta nuevamente.";
  }
}
