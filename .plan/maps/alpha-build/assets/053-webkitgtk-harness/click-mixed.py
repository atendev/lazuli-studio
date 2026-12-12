exec(open(S+'/lib.py').read())
for i in range(6):
    reload(); doc('ch'); mv(500,500); wheel(80+20*i); time.sleep([1,.3,0,0,.1,.6][i]); b=state(); click(); check(f'first-click {i}',b)
for i in range(24):
    mv(400+10*i,200+25*i); wheel(40, 1 if i%4<2 else -1); time.sleep([0,.02,.1,.5][i%4]); b=state(); down(); time.sleep(.06)
    x,y=px
    if i%3==1: mv(x+2,y+1)
    if i%3==2: mv(x-1,y-2); time.sleep(.1); mv(x,y-1)
    up(); check(f'focused {i}',b)
for i in range(6):
    doc('a'); doc('ch'); mv(500,450+20*i); wheel(100); time.sleep(.2*i); b=state(); click(); check(f'switch {i}',b)
for i in range(6):
    ev('__V().scrollDOM.scrollTop='+str(9000+3000*i)); time.sleep([0,.02,.1,.3,0,.5][i]); mv(500,300+50*i); b=state(); click(); check(f'scrollbar-like {i}',b)
# click inside existing selection / link / properties etc: every y on one screen
for i in range(20):
    wheel(13); time.sleep(.1); mv(360+21*i,120+38*i); b=state(); click(); check(f'sweep {i}',b)
print('bad',bad)
