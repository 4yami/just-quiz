<!-- app/components/QuizComments.vue -->
<script setup lang="ts">
import { COMMENT_MAX_LENGTH, type Comment } from '~~/shared/comment';

const props = defineProps<{
  quizId: string;
}>();

const route = useRoute();
const { user, isAuthenticated } = useAuth();
const {
  comments,
  isLoading,
  isSubmitting,
  error,
  load,
  add,
  remove,
} = useQuizComments(() => props.quizId);

const body = ref('');
const formError = ref<string | null>(null);
const commentToDelete = ref<Comment | null>(null);
const isDeleting = ref(false);
const deleteError = ref<string | null>(null);

const draftLength = computed(() => body.value.trim().length);
const canSubmit = computed(
  () =>
    isAuthenticated.value &&
    draftLength.value > 0 &&
    draftLength.value <= COMMENT_MAX_LENGTH &&
    !isSubmitting.value
);

const loginTarget = computed(() => ({
  path: '/login',
  query: { redirect: route.fullPath },
}));

onMounted(() => {
  void load();
});

watch(
  () => props.quizId,
  () => {
    body.value = '';
    formError.value = null;
    deleteError.value = null;
    void load();
  }
);

const formatInitials = (username: string): string => {
  const parts = username
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
};

const formatTime = (timestamp: number): string => {
  const diff = Math.max(0, Date.now() - timestamp);
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  const week = 7 * day;

  if (diff < minute) return 'just now';
  if (diff < hour) return `${Math.floor(diff / minute)}m ago`;
  if (diff < day) return `${Math.floor(diff / hour)}h ago`;
  if (diff < week) return `${Math.floor(diff / day)}d ago`;

  const date = new Date(timestamp);
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
  });
};

const formatFullDate = (timestamp: number): string =>
  new Date(timestamp).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

const handleSubmit = async () => {
  if (!canSubmit.value) return;

  formError.value = null;

  try {
    const created = await add({ body: body.value.trim() });
    body.value = '';
    await nextTick();
    document
      .getElementById(`comment-${created.id}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (err: any) {
    formError.value = err?.message || 'Could not post your comment. Please try again.';
  }
};

const handleKeydown = (event: KeyboardEvent) => {
  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
    event.preventDefault();
    void handleSubmit();
  }
};

const requestDelete = (comment: Comment) => {
  deleteError.value = null;
  commentToDelete.value = comment;
};

const cancelDelete = () => {
  commentToDelete.value = null;
};

const handleConfirmDelete = async () => {
  if (!commentToDelete.value || isDeleting.value) return;

  isDeleting.value = true;
  deleteError.value = null;

  try {
    await remove(commentToDelete.value.id);
    commentToDelete.value = null;
  } catch (err: any) {
    deleteError.value = err?.message || 'Could not delete this comment. Please try again.';
    commentToDelete.value = null;
  } finally {
    isDeleting.value = false;
  }
};
</script>

<template>
  <section class="space-y-4" aria-labelledby="comments-heading">
    <div class="flex items-center gap-3">
      <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
        <AppIcon name="lucide:messages-square" class="h-5 w-5" :stroke-width="2.5" />
      </span>
      <div>
        <h2 id="comments-heading" class="font-display text-2xl tracking-tight text-foreground">
          Discussion
        </h2>
        <p class="text-sm text-muted-foreground">
          {{ comments.length }} {{ comments.length === 1 ? 'comment' : 'comments' }}
        </p>
      </div>
    </div>

    <div class="card-surface p-6 sm:p-8">
      <!-- Composer -->
      <form v-if="isAuthenticated" class="space-y-3" @submit.prevent="handleSubmit">
        <label for="comment-body" class="sr-only">Write a comment</label>
        <textarea id="comment-body" v-model="body" rows="3" :maxlength="COMMENT_MAX_LENGTH"
          placeholder="Share your thoughts about this quiz..."
          class="w-full resize-y rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-accent focus:bg-card focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 focus:ring-offset-background"
          @keydown="handleKeydown" />

        <div class="flex items-center justify-between gap-3">
          <span class="text-xs text-muted-foreground">
            {{ draftLength }}/{{ COMMENT_MAX_LENGTH }}
            <span class="hidden sm:inline">· Ctrl/Cmd + Enter to post</span>
          </span>
          <button type="submit" class="btn-primary !px-4 !py-2.5" :disabled="!canSubmit">
            <AppIcon v-if="isSubmitting" name="lucide:loader-circle" class="h-4 w-4 animate-spin" />
            <AppIcon v-else name="lucide:send" class="h-4 w-4" :stroke-width="2.5" />
            {{ isSubmitting ? 'Posting...' : 'Post comment' }}
          </button>
        </div>

        <p v-if="formError" class="alert-error inline-flex w-full items-start gap-2 px-3 py-2.5 text-sm">
          <AppIcon name="lucide:info" class="mt-0.5 h-4 w-4 shrink-0" />
          <span>{{ formError }}</span>
        </p>
      </form>

      <!-- Guest prompt -->
      <div v-else
        class="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-start gap-3">
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
            <AppIcon name="lucide:message-circle" class="h-4 w-4" :stroke-width="2.5" />
          </span>
          <div>
            <p class="text-sm font-medium text-foreground">Join the discussion</p>
            <p class="text-sm text-muted-foreground">Log in to leave a comment on this quiz.</p>
          </div>
        </div>
        <NuxtLink :to="loginTarget" class="btn-outline shrink-0 !py-2.5">
          <AppIcon name="lucide:log-in" class="h-4 w-4" :stroke-width="2.5" />
          Log in
        </NuxtLink>
      </div>

      <p v-if="deleteError" class="alert-error mt-4 inline-flex w-full items-start gap-2 px-3 py-2.5 text-sm">
        <AppIcon name="lucide:info" class="mt-0.5 h-4 w-4 shrink-0" />
        <span>{{ deleteError }}</span>
      </p>

      <!-- Comment list -->
      <div class="mt-6">
        <div v-if="isLoading" class="flex items-center gap-3 py-2 text-sm text-muted-foreground" role="status">
          <AppIcon name="lucide:loader-circle" class="h-4 w-4 animate-spin" />
          Loading comments...
        </div>

        <div v-else-if="error"
          class="alert-error flex flex-col gap-3 px-3 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between">
          <span class="flex items-start gap-2">
            <AppIcon name="lucide:info" class="mt-0.5 h-4 w-4 shrink-0" />
            <span>{{ error }}</span>
          </span>
          <button type="button" class="btn-outline shrink-0 !px-3 !py-2 text-xs" @click="load">
            <AppIcon name="lucide:rotate-cw" class="h-3.5 w-3.5" :stroke-width="2.5" />
            Retry
          </button>
        </div>

        <div v-else-if="comments.length === 0"
          class="flex flex-col items-center rounded-xl border-2 border-dashed border-border bg-muted/20 px-6 py-10 text-center">
          <div class="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/10">
            <AppIcon name="lucide:message-circle" class="h-6 w-6 text-accent" :stroke-width="2.5" />
          </div>
          <p class="font-medium text-foreground">No comments yet</p>
          <p class="mt-1 text-sm text-muted-foreground">Start the discussion with the first comment.</p>
        </div>

        <ol v-else class="space-y-4">
          <li v-for="comment in comments" :id="`comment-${comment.id}`" :key="comment.id"
            class="flex gap-3 rounded-xl border border-border bg-background/40 p-4">
            <span
              class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-accent text-xs font-semibold text-white shadow-sm"
              aria-hidden="true">
              {{ formatInitials(comment.author.username) }}
            </span>

            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span class="text-sm font-semibold text-foreground">{{ comment.author.username }}</span>
                <time class="text-xs text-muted-foreground"
                  :datetime="new Date(comment.createdAt).toISOString()"
                  :title="formatFullDate(comment.createdAt)">
                  {{ formatTime(comment.createdAt) }}
                </time>

                <button v-if="user?.id === comment.author.id" type="button"
                  class="ml-auto inline-flex items-center gap-1 rounded-lg p-1.5 text-xs text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                  :aria-label="`Delete comment by ${comment.author.username}`" @click="requestDelete(comment)">
                  <AppIcon name="lucide:trash-2" class="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>

              <p class="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                {{ comment.body }}
              </p>
            </div>
          </li>
        </ol>
      </div>
    </div>

    <ConfirmDialog v-if="commentToDelete" title="Delete comment?"
      message="This comment will be permanently deleted." confirm-label="Delete" cancel-label="Cancel" danger
      @confirm="handleConfirmDelete" @cancel="cancelDelete" />
  </section>
</template>
