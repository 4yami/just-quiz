import { requireUser } from "../../../../utils/auth";
import { getCommentService } from "../../../../utils/commentService";

export default defineEventHandler(async (event) => {
  const user = requireUser(event);
  const quizId = getRouterParam(event, "id");

  if (!quizId) {
    throw createError({ statusCode: 404, statusMessage: "Quiz not found" });
  }

  const result = getCommentService().create(quizId, user.id, await readBody(event));

  if (!result.ok) {
    setResponseStatus(event, result.status);
    return { errors: result.errors };
  }

  setResponseStatus(event, 201);
  return result.value;
});
