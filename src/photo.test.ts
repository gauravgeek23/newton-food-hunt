import { expect, it } from 'vitest'
import { photoUrl } from './lib'

it('asks each photo server for the size it is shown at, and leaves unknown servers alone', () => {
  expect(photoUrl('https://b.zmtcdn.com/data/a.jpg', 240, 240)).toBe('https://b.zmtcdn.com/data/a.jpg?fit=around%7C240:240&crop=240:240;*,*')
  expect(photoUrl('https://dt4l9bx31tioh.cloudfront.net/a/0.jpg?width=818&height=450&mode=fit', 240, 240)).toBe('https://dt4l9bx31tioh.cloudfront.net/a/0.jpg?width=240&height=240&mode=crop')
  expect(photoUrl('https://example.com/a.jpg?x=1', 240, 240)).toBe('https://example.com/a.jpg?x=1')
})
