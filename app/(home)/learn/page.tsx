import { createClient } from "@/lib/supabase/server";
import { getLearningPathLevels } from "@/lib/learning/levels";
import { getCurrentUserLevel } from "@/lib/learning/user";
import { LearningPath } from "@/components/features/learning-path";

export default async function EnglishPage() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("User is not authenticated");
  }

  const proficiencyLevel = await getCurrentUserLevel();
  const learningPathLevels = [...getLearningPathLevels(proficiencyLevel)];

  // 1. Fetch Levels + Lessons
  const { data: levels, error: levelsError } = await supabase
    .from("levels")
    .select(
      `
        id,
        name,
        description,
        lessons (
          id,
          letter,
          name,
          description
        )
      `
    )
    .in("name", learningPathLevels)
    .order("name", { ascending: true })
    .order("letter", {
      referencedTable: "lessons",
      ascending: true,
    });

  if (levelsError) {
    throw new Error(levelsError.message);
  }

  // Helper: paginate to avoid Supabase's default row limit
  async function fetchAll(
    table: "vocabularies" | "user_vocab_mastery",
    columns: string,
    userId?: string
  ) {
    const results: Record<string, any>[] = [];
    const pageSize = 1000;

    for (let offset = 0; ; offset += pageSize) {
      let query = supabase
        .from(table)
        .select(columns)
        .range(offset, offset + pageSize - 1);

      if (userId) {
        query = query.eq("user_id", userId);
      }

      const { data, error } = await query;

      if (error) {
        throw new Error(`Failed to fetch ${table}: ${error.message}`);
      }

      results.push(...(data ?? []));

      if (!data || data.length < pageSize) break;
    }

    return results;
  }

  // 2. Fetch vocabularies and current user's mastery
  const [vocabularies, mastery] = await Promise.all([
    fetchAll("vocabularies", "id, level, initial"),
    fetchAll(
      "user_vocab_mastery",
      `vocabulary_id,
       recognition_qualified,
       pronunciation_qualified,
       listening_qualified`,
      user.id
    ),
  ]);

  // 3. Build set of learned vocabulary IDs
  const learnedIds = new Set(
    mastery
      .filter(
        (row) =>
          row.recognition_qualified === true ||
          row.pronunciation_qualified === true ||
          row.listening_qualified === true
      )
      .map((row) => row.vocabulary_id)
  );

  // 4. Count vocabulary and learned words per level + letter
  const counts = new Map<string, { total: number; learned: number }>();

  for (const vocab of vocabularies) {
    if (!vocab.level || !vocab.initial) continue;

    const key =
      `${String(vocab.level).trim().toUpperCase()}::` + String(vocab.initial).trim().toUpperCase();

    const current = counts.get(key) ?? {
      total: 0,
      learned: 0,
    };

    current.total += 1;

    if (learnedIds.has(vocab.id)) {
      current.learned += 1;
    }

    counts.set(key, current);
  }

  // 5. Map progress into the original LearningPath shape
  const levelsData = (levels ?? []).map((level) => ({
    ...level,
    lessons: (level.lessons ?? []).map((lesson) => {
      const key = `${level.name.trim().toUpperCase()}::` + lesson.letter.trim().toUpperCase();

      const { total, learned } = counts.get(key) ?? {
        total: 0,
        learned: 0,
      };

      return {
        ...lesson,
        learned_words: learned,
        total_words: total,
        progress: total > 0 ? Math.round((learned / total) * 100) : 0,
      };
    }),
  }));

  return <LearningPath levelsData={levelsData} />;
}
