// A centered dissolve uses endpoint handles outside each cut. The audio clock never moves.
export function dissolveAt(frame,boundary,radius){
 if(!radius||frame<boundary-radius||frame>=boundary+radius)return;
 const u=(frame-boundary+radius+.5)/(2*radius);
 return u*u*(3-2*u);
}
