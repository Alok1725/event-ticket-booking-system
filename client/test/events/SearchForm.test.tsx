import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SearchForm } from '../../src/events/SearchForm';

// Tests run in Asia/Kolkata (UTC+05:30); see vite.config.ts.
function setup() {
  const onSearch = vi.fn();
  render(<SearchForm onSearch={onSearch} />);
  return { onSearch, user: userEvent.setup() };
}

describe('SearchForm', () => {
  it('is a labelled search landmark with a labelled control for every filter', () => {
    setup();

    expect(screen.getByRole('search', { name: 'Search events' })).toBeInTheDocument();
    for (const label of [
      'Event name',
      'Venue',
      'Category',
      'From date',
      'To date',
      'Min price (₹)',
      'Max price (₹)',
    ]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
  });

  it('searches with what was typed, converting rupees to paise and days to exact instants', async () => {
    const { onSearch, user } = setup();

    await user.type(screen.getByLabelText('Event name'), 'rock');
    await user.type(screen.getByLabelText('Venue'), 'mumbai');
    await user.selectOptions(screen.getByLabelText('Category'), 'concert');
    await user.type(screen.getByLabelText('From date'), '2027-03-01');
    await user.type(screen.getByLabelText('To date'), '2027-03-31');
    await user.type(screen.getByLabelText('Min price (₹)'), '499.50');
    await user.type(screen.getByLabelText('Max price (₹)'), '2000');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    expect(onSearch).toHaveBeenCalledWith({
      name: 'rock',
      venue: 'mumbai',
      category: 'concert',
      from: '2027-02-28T18:30:00.000Z', // 1 Mar, 00:00 IST
      to: '2027-03-31T18:29:59.999Z', // 31 Mar, 23:59:59.999 IST
      minPrice: '49950',
      maxPrice: '200000',
    });
  });

  it('leaves untouched filters blank, so they are not applied', async () => {
    const { onSearch, user } = setup();

    await user.type(screen.getByLabelText('Event name'), 'jazz');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    expect(onSearch).toHaveBeenCalledWith({
      name: 'jazz',
      venue: '',
      category: '',
      from: '',
      to: '',
      minPrice: '',
      maxPrice: '',
    });
  });

  it.each([
    [
      'the min price is above the max price',
      { 'Min price (₹)': '900', 'Max price (₹)': '500' },
      'Min price cannot be more than max price.',
    ],
    [
      'the from date is after the to date',
      { 'From date': '2027-04-02', 'To date': '2027-04-01' },
      'From date cannot be after to date.',
    ],
  ])('explains, and does not search, when %s', async (_case, values, message) => {
    const { onSearch, user } = setup();

    for (const [label, value] of Object.entries(values)) {
      await user.type(screen.getByLabelText(label), value);
    }
    await user.click(screen.getByRole('button', { name: 'Search' }));

    expect(screen.getByRole('alert')).toHaveTextContent(message);
    expect(onSearch).not.toHaveBeenCalled();
  });

  it('clears every field and searches with no filters', async () => {
    const { onSearch, user } = setup();
    await user.type(screen.getByLabelText('Event name'), 'rock');
    await user.selectOptions(screen.getByLabelText('Category'), 'sports');

    await user.click(screen.getByRole('button', { name: 'Clear' }));

    expect(screen.getByLabelText('Event name')).toHaveValue('');
    expect(screen.getByLabelText('Category')).toHaveValue('');
    expect(onSearch).toHaveBeenLastCalledWith({});
  });
});
