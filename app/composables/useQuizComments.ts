import { toValue, type MaybeRefOrGetter } from "vue";
import type { Comment, CommentInput } from "~~/shared/comment";
import { createCommentApi, type CommentFetcher } from "~/utils/commentApi";

export const useQuizComments = (quizId: MaybeRefOrGetter<string>) => {
  const api = createCommentApi($fetch as unknown as CommentFetcher);

  const comments = ref<Comment[]>([]);
  const isLoading = ref(false);
  const isSubmitting = ref(false);
  const error = ref<string | null>(null);

  const load = async () => {
    isLoading.value = true;
    error.value = null;
    comments.value = [];

    try {
      comments.value = await api.list(toValue(quizId));
    } catch (err: any) {
      error.value = err?.message || "Could not load comments. Is the local server running?";
    } finally {
      isLoading.value = false;
    }
  };

  const add = async (input: CommentInput): Promise<Comment> => {
    isSubmitting.value = true;

    try {
      const created = await api.create(toValue(quizId), input);
      comments.value = [...comments.value, created];
      return created;
    } finally {
      isSubmitting.value = false;
    }
  };

  const remove = async (commentId: string): Promise<void> => {
    await api.remove(toValue(quizId), commentId);
    comments.value = comments.value.filter((comment) => comment.id !== commentId);
  };

  return {
    comments,
    isLoading,
    isSubmitting,
    error,
    load,
    add,
    remove,
  };
};
