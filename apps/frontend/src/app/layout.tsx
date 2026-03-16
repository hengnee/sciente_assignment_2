import './globals.scss';
import type { Metadata } from 'next';
import styles from './layout.module.scss';

export const metadata: Metadata = {
  title: 'CSV Data Manager',
  description: 'Upload, manage, and collaborate on CSV data in real-time',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <header className={styles.header}>
          <div className={styles.headerContent}>
            <h1 className={styles.headerTitle}>
              CSV Data Manager
            </h1>
            <p className={styles.headerDescription}>
              Upload, search, and collaborate on CSV datasets in real-time
            </p>
          </div>
        </header>
        <main className={styles.mainContent}>
          {children}
        </main>
      </body>
    </html>
  );
}
