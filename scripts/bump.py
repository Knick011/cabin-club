#!/usr/bin/env python3
"""Run after changing any file: bumps the app version so every phone loads one matching set of files.
   python3 scripts/bump.py"""
import os, re, glob
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));os.chdir(root)
sw=open('sw.js').read()
n=int(re.search(r"cabin-v(\d+)",sw).group(1))+1
html=open('index.html').read()
html=re.sub(r'((?:src|href)="(?:js|css)/[^"?]+\.(?:js|css))(?:\?v=\d+)?"',lambda m:m.group(1)+'?v=%d"'%n,html)
open('index.html','w').write(html)
local=sorted(set(re.findall(r'(?:src|href)="((?:js|css)/[^"]+)"',html)))
files=['./','index.html','manifest.webmanifest']+local+sorted(glob.glob('js/vendor/*.js'))+sorted(glob.glob('fonts/*.woff2'))+sorted(glob.glob('data/*.json'))+sorted(glob.glob('img/*.png'))+sorted(glob.glob('img/*.svg'))+sorted(glob.glob('icons/*.png'))
sw=re.sub(r"const VERSION='cabin-v\d+';","const VERSION='cabin-v%d';"%n,sw)
sw=re.sub(r"const SHELL=\[.*?\];","const SHELL="+repr(sorted(set(files),key=files.index)).replace("'",'"')+";",sw,flags=re.S)
open('sw.js','w').write(sw)
print('cabin-v%d'%n,len(files),'files')
