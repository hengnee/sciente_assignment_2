'use client';

import { useEffect, useRef } from 'react';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import styles from './SearchBar.module.scss';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
}

export function SearchBar({ value, onChange }: SearchBarProps) {
  const debounceTimer = useRef<ReturnType<typeof setTimeout>>();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVal = e.target.value;
    // Update display immediately
    onChange(newVal);
  };

  return (
    <div className={styles.searchWrapper}>
      <div className="card">
        <div className={styles.inputContainer}>
          <MagnifyingGlassIcon className={styles.searchIcon} />
          <input
            type="text"
            value={value}
            onChange={handleChange}
            placeholder="Search records..."
            className={`input-field ${styles.searchInput}`}
            data-testid="search-input"
          />
        </div>
      </div>
    </div>
  );
}
