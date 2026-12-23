// tape-room: loads what the pictures share (../_stage/stage.js), then this picture (picture.js), before the page has finished loading, so no note is missed
document.write('<script src="/options/visuals/_stage/stage.js"><\/script><script src="/options/visuals/tape-room/picture.js"><\/script>');
