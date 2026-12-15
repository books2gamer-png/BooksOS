# BooksOS Boot Animation Specification

- Descriptor file: `bootanimation/desc.txt` (`1080 2400 30`, Midnight Blue `#070C18` loop).
- Binary PNG frame sequences (`part0/`, `part1/`) are generated and packaged into `/system/media/bootanimation.zip` during release packaging rather than storing unverified binary placeholder images in source control.
