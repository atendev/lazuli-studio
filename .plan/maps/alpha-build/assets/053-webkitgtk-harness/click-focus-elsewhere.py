exec(open(S+'/lib.py').read())
print('UA',ev('navigator.userAgent'))
for i in range(8):
    reload(); doc('ch')
    if i%2: mv(500,250); click(); time.sleep(.3)
    if i<6: doc('ch')            # click the row of the open chapter: focus goes to the Binder
    else: ev('document.activeElement.blur()')
    mv(500,500); wheel([40,120,250,250,120,40,120,250][i]); time.sleep(1.2); b=state(); f=ev('document.activeElement.className+"|"+document.activeElement.getAttribute("role")')
    down(); time.sleep(.1); mv(501,501); time.sleep(.05); up()
    check(f'focus elsewhere {i} [{f}]',b)
    if i in(0,1): shot(f's6_{i}')
print('bad',bad)
