/* Small champion display helpers shared by grid, board and tracker. */

export function monogram(name) {
  const parts = name.replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return name.slice(0, 2).toUpperCase()
}

export function slug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
}
