import { getCommentService } from "../../../../utils/commentService";

export default defineEventHandler((event) => {
  const quizId = getRouterParam(event, "id");
  const comments = quizId ? getCommentService().list(quizId) : null;

  if (!comments) {
    throw createError({ statusCode: 404, statusMessage: "Quiz not found" });
  }

  return comments;
});
