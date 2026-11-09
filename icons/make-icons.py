"""Draws the toolbar icon at each size Chrome asks for.

Written by hand rather than with an image library because the mark is three
rectangles and a line, and a dependency to draw four rectangles is a
dependency to maintain forever.

The mark: bars of rising height crossed by a single rule. The bars are the
prices on the shelf, the rule is the minimum you have to clear, and the bar
that just crosses it is the whole product in one glyph.
"""
import struct
import zlib

BLUE = (29, 78, 216)
WHITE = (255, 255, 255)
DIM = (160, 190, 250)


def png(path, size):
    # Start transparent, then lay down a rounded square.
    px = [[(0, 0, 0, 0)] * size for _ in range(size)]
    radius = max(2, round(size * 0.22))

    def inside_rounded(x, y):
        cx = min(max(x, radius), size - 1 - radius)
        cy = min(max(y, radius), size - 1 - radius)
        dx, dy = x - cx, y - cy
        return dx * dx + dy * dy <= radius * radius

    for y in range(size):
        for x in range(size):
            if inside_rounded(x, y):
                px[y][x] = BLUE + (255,)

    # Three bars, rising. Proportions are of the whole icon so they hold at
    # every size rather than being tuned for one.
    pad = size * 0.22
    span = size - 2 * pad
    bar_w = max(1, round(span * 0.22))
    gap = (span - 3 * bar_w) / 2
    heights = (0.28, 0.44, 0.82)
    floor = size - pad

    for i, fraction in enumerate(heights):
        left = round(pad + i * (bar_w + gap))
        top = round(floor - span * fraction)
        colour = WHITE if i == 2 else DIM
        for y in range(max(0, top), min(size, round(floor))):
            for x in range(max(0, left), min(size, left + bar_w)):
                px[y][x] = colour + (255,)

    # The threshold: one rule the tallest bar clears and the others do not.
    rule_y = round(floor - span * 0.64)
    thickness = max(1, round(size * 0.07))
    for y in range(rule_y, min(size, rule_y + thickness)):
        for x in range(round(pad * 0.7), round(size - pad * 0.7)):
            if 0 <= x < size:
                px[y][x] = WHITE + (255,)

    raw = b''.join(
        b'\x00' + b''.join(struct.pack('4B', *px[y][x]) for x in range(size))
        for y in range(size)
    )

    def chunk(tag, data):
        return (
            struct.pack('>I', len(data))
            + tag
            + data
            + struct.pack('>I', zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    with open(path, 'wb') as out:
        out.write(b'\x89PNG\r\n\x1a\n')
        out.write(chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0)))
        out.write(chunk(b'IDAT', zlib.compress(raw, 9)))
        out.write(chunk(b'IEND', b''))


for s in (16, 48, 128):
    png(f'icons/icon{s}.png', s)
    print(f'icons/icon{s}.png')
