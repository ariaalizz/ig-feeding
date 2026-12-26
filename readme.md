# ig-feeding

give all your photos the same light and colors, then see how they look on your feed before you post.

live at https://ig-feeding.pages.dev

i made it because editing photos one by one so they match takes forever.

## what it does

- add a bunch of photos and they all come out with the same white, the same soft blacks and the same calm colors
- five tones: marshmallow, sugar, moonlight, vanilla and inkpot
- see them on a pretend profile, both the grid and the posts
- slide a line over the whole feed to compare before and after
- hold and drag a photo to move it
- crop to 3:4, 4:5, 1:1, 9:16 or keep the original shape
- save straight to your phone, or get a zip

your photos never leave your device. everything happens in the browser.

## run it

you need node. there's nothing to build.

```
npm run dev
npm test
```

## where things are

```
public/
  index.html
  css/app.css
  js/
    app.js        starts everything
    color.js      reads the light and changes it
    photos.js     opens, draws and exports photos
    store.js      remembers photos and settings
    state.js      tones, settings and the list of photos
    feed.js       the grid: add, compare, move
    tools.js      the bottom panel
    editor.js     one photo at a time
    profile.js    the pretend profile
    download.js   the save sheet
    save.js       phone, download or zip
test/
```

## how the color part works

it looks for the background, which is usually the biggest bright area without much color. from there it knows how bright the photo is and if the light was yellow, blue or green. then it moves that background to the white of the tone you picked, and the rest of the photo follows.

works best on light backgrounds like a desk, paper or bedsheets. it goes easier on beaches and night photos so they don't look weird.

## branches

- `main` is what's live. every push deploys to cloudflare pages
- `dev` is where things get tried first. it has its own preview at https://dev.ig-feeding.pages.dev
- anything new starts from `dev` with a name like `feat/`, `fix/` or `docs/`, and goes back to `dev` when it's done

commits are short, lowercase and in english.

## fonts

emilys candy, glass antiqua and dm sans, all under the sil open font license. the licenses are in `public/fonts`.
