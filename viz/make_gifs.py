"""Ghép khung hình thành GIF: results/viz/*.gif"""
import glob
from PIL import Image


def gif(prefix, out, dur, last=2200, width=1000):
    fs = sorted(glob.glob(f"frames/{prefix}_*.png"))
    ims = []
    for f in fs:
        im = Image.open(f).convert("RGB")
        im = im.resize((width, int(im.height * width / im.width)), Image.LANCZOS)
        ims.append(im.quantize(colors=160, method=Image.MEDIANCUT, dither=Image.NONE))
    durs = [dur] * (len(ims) - 1) + [last]
    ims[0].save(out, save_all=True, append_images=ims[1:], duration=durs, loop=0, optimize=True)
    print(out, len(ims), "khung")


gif("bf", "../results/viz/bruteforce.gif", 550)
gif("km", "../results/viz/kmeans.gif", 800)
gif("ivf", "../results/viz/ivf_search.gif", 1300, last=2500)
