/**
 * Formats a given date to US Standard 12-hour format (e.g. 3:45 PM)
 * automatically adjusted to the user's local timezone.
 */
export const formatSmartTime = (dateInput) => {
  if (!dateInput) return '';
  
  let safeDateInput = dateInput;
  if (typeof safeDateInput === 'string') {
    // Ensure strict ISO 8601 formatting for React Native Hermes engine
    safeDateInput = safeDateInput.replace(' ', 'T');
    
    // If Supabase returns a timestamp without a timezone marker, force it to UTC
    if (!safeDateInput.endsWith('Z') && !safeDateInput.includes('+') && safeDateInput.split('-').length <= 3) {
      safeDateInput += 'Z';
    }
  }
  
  const date = new Date(safeDateInput);
  
  // Check if date is valid
  if (isNaN(date.getTime())) return '';
  
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });
};
