"""Bake hand-laid indexed sprite frames for the new 2D Boss and mire creatures."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT=Path(__file__).resolve().parents[1]/'apps/client/public/sprites/act-one'
P={'.':(0,0,0,0),'@':'#161c26','b':'#603b3d','r':'#974843','R':'#ca6658','g':'#8a573d','G':'#bd8f4f','Y':'#f0c87b','s':'#867f75','w':'#c6c1a6','W':'#eee8c5','e':'#ea7450','m':'#345850','M':'#547761','a':'#7d9768','A':'#adbf87','o':'#263544','j':'#557180','J':'#85a8a9'}
king=[
'...@...@...@........','..@G@.@G@.@G@.......','..@YG@GYG@GY@.......','...@GGGGGGG@........','...@YGGYGGY@........','....@wwwwW@.....@...','...@w@ww@W@....@e@..','...@wewweW@....@G@..','....@WwWs@.....@g@..','....@sww@......@g@..','..@@r@w@r@@...@yg@..','..@RRrGGrRR@..@wg@..','.@rRsw@wsRr@..@sg@..','.@Rrsw@wsrr@...@g@..','.@Rr@sws@rr@...@g@..','.@Rrsw@wsrr@...@g@..','.@rb@sSs@br@...@g@..','.@rb@@w@@br@...@g@..','.@r@ws@sw@r@...@g@..','.@b@w@.@w@b@...@g@..','.@b@w@.@w@b@...@g@..','.@bb@@.@@bb@....@@..','..@@s@.@s@@.........','...@w@.@w@..........','...@@@.@@@..........']
slime=[
'.....@@@@@@.....','...@@AAAAaa@@...','..@AAaaAAAAAm@..','..@AaAAAAaaaM@..','.@AMaAMMaaMMMm@.','.@aM@MaaM@MMmm@.','.@MMMmaaMMMmmo@.','..@MmmMMMMmo@@..','...@@@@@@@@@@...']
jelly=[
'.....@@@@@@.....','...@@JJJJjj@@...','..@jJJjJJJJJo@..','..@JJjJJjjJJo@..','.@JoJ@jj@JjJoo@.','..@@oojjoooo@@..','...@oo@oo@oo@...','..@o@.@o@.@o@...','..@@...@...@@...']

def bake(name,rows):
 im=Image.new('RGBA',(max(map(len,rows)),len(rows)))
 from PIL import ImageColor
 for y,row in enumerate(rows):
  for x,c in enumerate(row):
   col=P.get(c,P.get(c.lower(),P['s']));im.putpixel((x,y),ImageColor.getcolor(col,'RGBA') if isinstance(col,str) else col)
 im.save(ROOT/(name+'.png'))

def bake_props():
 im=Image.new('RGBA',(40,48));d=ImageDraw.Draw(im)
 d.polygon([(11,46),(17,37),(16,29),(12,24),(10,16),(18,22),(20,11),(24,13),(23,28),(25,35),(29,44),(23,45),(20,42),(17,46)],fill='#3a2a2a',outline='#151b21')
 d.line([(18,41),(21,33),(19,25)],fill='#78624d',width=2)
 for shape,color in [([(1,22),(8,12),(14,7),(22,9),(29,3),(34,10),(39,14),(37,24),(30,32),(23,29),(16,33),(8,29)],'#243323'), ([(2,21),(8,13),(16,15),(21,21),(15,27),(9,26)],'#41573b'), ([(16,15),(20,8),(28,5),(34,12),(31,18),(24,20)],'#566548'), ([(29,16),(36,15),(37,21),(32,27),(24,28),(26,21)],'#394e39')]:d.polygon(shape,fill=color)
 for x,y in [(8,18),(18,14),(31,10),(29,22),(13,24)]:d.rectangle((x,y,x+2,y+1),fill='#a46a52')
 im.save(ROOT/'briar-tree.png')
 im=Image.new('RGBA',(32,27));d=ImageDraw.Draw(im)
 d.polygon([(1,23),(4,17),(12,15),(14,5),(20,1),(25,4),(29,17),(31,22),(24,26),(6,26)],fill='#263c36',outline='#142422')
 d.polygon([(7,22),(14,19),(17,8),(20,5),(24,7),(25,17),(27,23)],fill='#536e5f')
 d.line([(10,21),(18,18),(19,10),(22,9)],width=2,fill='#78947a')
 im.save(ROOT/'mire-reef.png')

if __name__=='__main__':
 ROOT.mkdir(parents=True,exist_ok=True)
 for name,rows in [('bone-king',king),('slime',slime),('jelly',jelly)]:bake(name,rows)
 bake_props()
