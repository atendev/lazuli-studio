// usage: fi cmd... ; m X Y | d | u | c | dc | kd N | ku N | s MS | drag X1 Y1 X2 Y2
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <wayland-client.h>
#include "fi.h"
static struct org_kde_kwin_fake_input *f;
static void g(void*d,struct wl_registry*r,uint32_t n,const char*i,uint32_t v){ if(!strcmp(i,"org_kde_kwin_fake_input")) f=wl_registry_bind(r,n,&org_kde_kwin_fake_input_interface,v<4?v:4);}
static void gr(void*d,struct wl_registry*r,uint32_t n){}
static struct wl_display*D;
static void fl(int ms){wl_display_roundtrip(D);usleep(ms*1000);}
static void mv(double x,double y){org_kde_kwin_fake_input_pointer_motion_absolute(f,wl_fixed_from_double(x),wl_fixed_from_double(y));fl(25);}
static void b(int s){org_kde_kwin_fake_input_button(f,0x110,s);fl(40);}
int main(int c,char**a){
  D=wl_display_connect("wl-chrome060-g2"); if(!D){puts("no wl-chrome060-g2");return 1;}
  struct wl_registry*r=wl_display_get_registry(D);static struct wl_registry_listener l={g,gr};wl_registry_add_listener(r,&l,0);wl_display_roundtrip(D);
  if(!f){puts("no fake_input");return 2;}
  org_kde_kwin_fake_input_authenticate(f,"probe","test");fl(50);
  for(int i=1;i<c;i++){
    if(!strcmp(a[i],"m")){mv(atof(a[i+1]),atof(a[i+2]));i+=2;}
    else if(!strcmp(a[i],"rc")){org_kde_kwin_fake_input_button(f,0x111,1);fl(40);org_kde_kwin_fake_input_button(f,0x111,0);fl(40);}else if(!strcmp(a[i],"d"))b(1);else if(!strcmp(a[i],"u"))b(0);
    else if(!strcmp(a[i],"c")){b(1);b(0);}else if(!strcmp(a[i],"dc")){b(1);b(0);b(1);b(0);}
    else if(!strcmp(a[i],"kd")){org_kde_kwin_fake_input_keyboard_key(f,atoi(a[++i]),1);fl(40);}
    else if(!strcmp(a[i],"ku")){org_kde_kwin_fake_input_keyboard_key(f,atoi(a[++i]),0);fl(40);}
    else if(!strcmp(a[i],"s"))fl(atoi(a[++i]));
    else if(!strcmp(a[i],"drag")){double x=atof(a[i+1]),y=atof(a[i+2]),X=atof(a[i+3]),Y=atof(a[i+4]);i+=4;mv(x,y);fl(80);b(1);for(int k=1;k<=20;k++)mv(x+(X-x)*k/20,y+(Y-y)*k/20);fl(150);b(0);}
  } fl(50);return 0;}
