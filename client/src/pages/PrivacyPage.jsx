import PolicyLayout from './PolicyLayout';

const sections = [
  [
    'Account and workspace',
    'TaskFlow stores your name, email, password hash, preferences, tasks and subtasks to provide your workspace. Deadlines, status and completion dates power reminders and reports. The API uses session records to control access.',
  ],
  [
    'Browser storage',
    'A necessary HTTP-only cookie signs you in for up to seven days. Browser storage may retain theme, layout and notification preferences. On a shared device, sign out and clear site data when finished.',
  ],
  [
    'Service providers',
    'Hosting and database providers process app data. Operational records can include request IDs, status codes and timings. When email is enabled, the email provider processes your address and account verification or recovery messages. Keep account links private.',
  ],
  [
    'Optional AI',
    'Mock suggestions run on the TaskFlow server without sending tasks to a model provider. If live AI is configured and you opt in, requesting a suggestion can send the task title, category and description to Anthropic, including unsaved edits. You can turn off future sharing in Settings. Review generated text before saving.',
  ],
  [
    'Retention and deletion',
    'A persistent installation keeps workspace records until you remove them or delete your account. Temporary demo data can disappear when the server stops. In Settings, export your data before deleting your account. Deletion removes your active account and tasks and ends session access. Backup copies may remain until the operator’s backup cycle expires. Clearing browser storage and deleting downloaded files are separate steps.',
  ],
];

export default function PrivacyPage() {
  return <PolicyLayout title="Privacy policy" sections={sections} />;
}
