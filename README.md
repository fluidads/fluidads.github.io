# fluidads

See one image or line of copy in 12 standard display ad sizes at once.

**Use it: https://fluidads.github.io**

- Open a local image, type a headline and button, or use both
- Mark the part of the picture that matters. Every crop centres on it, and any size that cuts it is flagged
- Safe margin check, text contrast, and a warning when a picture has to be enlarged
- File weight for each size, compared with the IAB guideline or your own limit
- Export one size, or all of them in a zip, as PNG or JPEG
- Images stay on your device. No dependencies, build step, tracking or server

## Sizes

300x250, 728x90, 160x600, 320x50, 300x600, 970x250, 970x90, 320x100, 336x280, 300x50, 120x600 and 468x60.

Weight guidelines come from the [IAB fixed size specification](https://www.iab.com/wp-content/uploads/2019/04/IABNewAdPortfolio_LW_FixedSizeSpec.pdf), for the sizes it lists. That limit covers the whole ad when first loaded. Always check your ad network's own rules.

## Limits

- Static ads only. The first frame is used from an animated image
- Two fixed arrangements: picture beside text, or picture above text
- Text uses your device's Helvetica or Arial, so it can differ slightly between computers
- Exports are at 1x size
- File weight depends on your browser's encoder

## Develop

```sh
npm test        # needs Node 20 or later
npm start       # http://localhost:8000
```

`core.js` has no DOM access. It holds the crop, text fitting and zip code.

Not affiliated with IAB, Google or any ad network.

## License

MIT
