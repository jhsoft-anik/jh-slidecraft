import deckStructure from './skills/deck-structure.md?raw';
import visualDesign from './skills/visual-design.md?raw';
import contentAnalysis from './skills/content-analysis.md?raw';
import academicWebDesign from './skills/academic-web-design.md?raw';

/**
 * Bundled design skills.
 *
 * Four markdown skill files distilled from the best public GitHub skill
 * repositories (anthropics/skills, mblode/agent-skills,
 * proyecto26/slides-ai-plugin) and the studio master instruction for
 * interactive 16:9 academic web presentations. They are loaded before
 * generation so the model analyses the content first — audience,
 * structure, real numbers, sequences — and only then picks layouts,
 * instead of guessing.
 */
export interface DesignSkill {
  id: 'structure' | 'analysis' | 'visual' | 'academic-web';
  /** Short name used in progress text and prompts. */
  name: string;
  /** Which generation phase leans on this skill. */
  phase: 'analyze' | 'outline' | 'content' | 'polish';
  body: string;
}

export const DESIGN_SKILLS: DesignSkill[] = [
  {
    id: 'structure',
    name: 'Deck Structure',
    phase: 'outline',
    body: deckStructure.trim(),
  },
  {
    id: 'analysis',
    name: 'Content Analysis',
    phase: 'analyze',
    body: contentAnalysis.trim(),
  },
  {
    id: 'visual',
    name: 'Visual Design',
    phase: 'polish',
    body: visualDesign.trim(),
  },
  {
    id: 'academic-web',
    name: 'Academic Web Design',
    phase: 'polish',
    body: academicWebDesign.trim(),
  },
];

/** Skills relevant to one generation phase, joined for a prompt. */
export function skillsFor(phase: DesignSkill['phase']): string {
  return DESIGN_SKILLS.filter((skill) => skill.phase === phase)
    .map((skill) => skill.body)
    .join('\n\n');
}
