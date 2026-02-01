
export enum AppStage {
  VENTING = 'VENTING',
  SORTING = 'SORTING',
  FOCUSING = 'FOCUSING',
  HEALING = 'HEALING'
}

export interface MoodBubble {
  id: string;
  text: string;
  size: number;
}

export interface HealingResult {
  text: string;
  imageUrl: string;
}
