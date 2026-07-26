exports.maskPII = (str, type) => {
  if (!str || typeof str !== 'string' || str.trim().length === 0) return '';
  
  if (type === 'name') {
    return str.charAt(0) + '*'.repeat(Math.max(3, str.length - 1));
  }
  
  if (type === 'phone') {
    if (str.length <= 4) return '*'.repeat(str.length);
    return str.substring(0, 2) + '*'.repeat(str.length - 4) + str.substring(str.length - 2);
  }
  
  return '***';
};
