export function validatePassword(password, { username = "" } = {}) {
  const value = String(password ?? "");
  const errors = [];

  if (value.length < 8) errors.push("ter pelo menos 8 caracteres");
  if (!/[a-z]/.test(value)) errors.push("conter pelo menos 1 letra minúscula");
  if (!/[A-Z]/.test(value)) errors.push("conter pelo menos 1 letra maiúscula");
  if (!/[0-9]/.test(value)) errors.push("conter pelo menos 1 número");
  if (!/[^A-Za-z0-9]/.test(value)) errors.push("conter pelo menos 1 caractere especial (ex.: !@#$%)");
  if (/\s/.test(value)) errors.push("não conter espaços");

  const normalizedUsername = String(username || "").trim().toLowerCase();
  if (normalizedUsername && value.toLowerCase().includes(normalizedUsername)) {
    errors.push("não conter o nome de usuário");
  }

  // Avoid very repetitive passwords like "aaaaaaaa"
  if (value.length >= 8 && /^(.)\1+$/.test(value)) {
    errors.push("não ser uma repetição do mesmo caractere");
  }

  return {
    ok: errors.length === 0,
    errors,
    message: errors.length === 0 ? "" : `A senha deve ${errors.join(", ")}.`,
  };
}

export const PASSWORD_POLICY_HINT =
  "Mínimo 8 caracteres, com maiúscula, minúscula, número e símbolo (sem espaços e sem conter o usuário).";
