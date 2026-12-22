import PolicyLayout from './PolicyLayout';

const sections = [
  [
    'Using TaskFlow',
    'Use your own account to manage work you are authorized to store. Keep your password and sign-in links private. Report unexpected access to the operator.',
  ],
  [
    'Acceptable use',
    'Do not access other accounts, disrupt service, bypass usage limits or upload unlawful content. Keep credentials and sensitive personal records out of task descriptions.',
  ],
  [
    'Suggestions',
    'Generated descriptions and steps can be inaccurate. Check them before relying on them. Use live suggestions only for content you are permitted to share with the provider.',
  ],
  [
    'Availability and exports',
    'Features may change or become unavailable. Keep independent copies of important work. Export your records in Settings before deleting your account. Treat exports as private files.',
  ],
];

export default function TermsPage() {
  return <PolicyLayout title="Terms of use" sections={sections} />;
}
