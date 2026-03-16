import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { SearchBar } from './SearchBar';

describe('SearchBar', () => {
  it('should render with placeholder', () => {
    render(<SearchBar value="" onChange={jest.fn()} />);
    expect(screen.getByPlaceholderText('Search records...')).toBeInTheDocument();
  });

  it('should display current value', () => {
    render(<SearchBar value="test query" onChange={jest.fn()} />);
    const input = screen.getByTestId('search-input') as HTMLInputElement;
    expect(input.value).toBe('test query');
  });

  it('should call onChange when typing', () => {
    const onChange = jest.fn();
    render(<SearchBar value="" onChange={onChange} />);

    const input = screen.getByTestId('search-input');
    fireEvent.change(input, { target: { value: 'search term' } });

    expect(onChange).toHaveBeenCalledWith('search term');
  });

  it('should have search icon', () => {
    render(<SearchBar value="" onChange={jest.fn()} />);
    const svg = document.querySelector('svg');
    expect(svg).toBeInTheDocument();
  });
});
