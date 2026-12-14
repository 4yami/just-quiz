import { requireUser } from "../../../../utils/auth";
import { getCommentService } from "../../../../utils/commentService";

export default defineEventHandler((event) => {
  const user = requireUser(event);
  const quizId = getRouterParam(event, "id");
  const commentId = getRouterParam(event, "commentId");

  if (!quizId || !commentId) {
    throw createError({ statusCode: 404, statusMessage: "Comment not found" });
  }

  const result = getCommentService().remove(quizId, commentId, user.id);

  if (!result.ok) {
    setResponseStatus(event, result.status);
    return { errors: result.errors };
  }

  setResponseStatus(event, 204);
  return null;
});
