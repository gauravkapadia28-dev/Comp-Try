export type SamplePictureId = 'dusk' | 'terrace' | 'pine' | 'ink';

export interface SamplePictureOption {
  id: SamplePictureId;
  label: string;
  description: string;
}

export const SAMPLE_PICTURES: SamplePictureOption[] = [
  {
    id: 'dusk',
    label: 'Evening window',
    description: 'Warm silhouette by a soft teal dusk window (sample)',
  },
  {
    id: 'terrace',
    label: 'Rooftop breeze',
    description: 'Minimalist sunlit portrait in soft stone tones (sample)',
  },
  {
    id: 'pine',
    label: 'Quiet park',
    description: 'Calm illustrated figure in muted spruce shades (sample)',
  },
  {
    id: 'ink',
    label: 'Notebook sketch',
    description: 'Simple monochrome line portrait on paper tone (sample)',
  },
];
