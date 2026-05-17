self.onmessage = function (e) {
  var data = e.data;

  if (data.type === 'redimensionar') {
    var img = new self.Image();
    img.onload = function () {
      var MAX = data.maxDimension || 1200;
      var w = img.width;
      var h = img.height;

      if (w > MAX || h > MAX) {
        if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
        else { w = Math.round(w * MAX / h); h = MAX; }
      }

      var canvas = new OffscreenCanvas(w, h);
      var ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      canvas.convertToBlob({ type: 'image/jpeg', quality: data.quality || 0.85 }).then(function (blob) {
        var reader = new FileReader();
        reader.onload = function () {
          self.postMessage({ type: 'redimensionada', dataUrl: reader.result, id: data.id });
        };
        reader.readAsDataURL(blob);
      });
    };
    img.src = data.dataUrl;
  }
};
