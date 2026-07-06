async function uploadImage(file, id, type) {
  const form = new FormData();
  form.append("file", file);
  form.append("id", id);
  form.append("type", type);

  const res = await fetch("http://localhost:8081/upload", {
    method: "POST",
    body: form
  });

  return await res.json();
}
