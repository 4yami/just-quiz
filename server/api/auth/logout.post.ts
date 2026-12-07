import { getAuthService } from "../../utils/authService";
import { clearSessionCookie, getSessionToken } from "../../utils/auth";

export default defineEventHandler((event) => {
  const token = getSessionToken(event);
  if (token) getAuthService().logout(token);

  clearSessionCookie(event);
  setResponseStatus(event, 204);
  return null;
});
