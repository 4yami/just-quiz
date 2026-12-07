import { getAuthService } from "../../utils/authService";
import { setSessionCookie } from "../../utils/auth";

export default defineEventHandler(async (event) => {
  const result = await getAuthService().login(await readBody(event));

  if (!result.ok) {
    setResponseStatus(event, result.status);
    return { errors: result.errors };
  }

  setSessionCookie(event, result.value.token, result.value.expiresAt);
  return { user: result.value.user };
});
