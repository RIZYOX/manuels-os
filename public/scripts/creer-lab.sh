#!/usr/bin/env bash
# Crée les machines du lab sur un hôte Proxmox VE 9.
# Ne supprime et n'écrase rien : un identifiant déjà pris est ignoré.
# Usage : RESEAU=10.10.10 UTILISATEUR=adminlab bash creer-lab.sh [--essai]
set -euo pipefail

RESEAU=${RESEAU:-10.10.10}
UTILISATEUR=${UTILISATEUR:-adminlab}
STOCKAGE=${STOCKAGE:-local-lvm}
PONT_LAN=${PONT_LAN:-vmbr1}
PONT_WAN=${PONT_WAN:-vmbr0}
CLE_SSH=${CLE_SSH:-/root/lab.pub}
MODELE=${MODELE:-9000}
IMAGE_URL=https://cloud.debian.org/images/cloud/trixie/latest
IMAGE=debian-13-genericcloud-amd64.qcow2
DOSSIER=/var/lib/vz/template

ESSAI=0
case "${1:-}" in
  '') ;;
  --essai) ESSAI=1 ;;
  *) echo "Option inconnue : $1 (seule --essai existe)" >&2; exit 2 ;;
esac

dire() { printf '\n==> %s\n' "$*"; }
arret() { printf 'Erreur : %s\n' "$*" >&2; exit 1; }
faire() { if ((ESSAI)); then printf '    '; printf '%q ' "$@"; printf '\n'; else "$@"; fi; }
existe() { ((ESSAI)) && return 1; qm status "$1" &>/dev/null || pct status "$1" &>/dev/null; }

[[ $RESEAU =~ ^([0-9]{1,3}\.){2}[0-9]{1,3}$ ]] || arret "RESEAU doit ressembler à 10.10.10"
if ! ((ESSAI)); then
  [[ $EUID -eq 0 ]] || arret "lancez ce script en root sur Proxmox"
  command -v qm >/dev/null || arret "commande qm absente : ce n'est pas un hôte Proxmox"
  [[ -s $CLE_SSH ]] || arret "clé publique introuvable : $CLE_SSH"
  pvesm status --storage "$STOCKAGE" >/dev/null || arret "stockage inconnu : $STOCKAGE"
  for pont in "$PONT_LAN" "$PONT_WAN"; do
    ip link show "$pont" &>/dev/null || arret "pont réseau absent : $pont"
  done
fi

creer_modele() {
  existe "$MODELE" && { dire "Modèle $MODELE déjà présent"; return; }
  dire "Modèle Debian 13 ($MODELE)"
  if [[ ! -f $DOSSIER/$IMAGE ]]; then
    faire wget -q --show-progress -O "$DOSSIER/$IMAGE.part" "$IMAGE_URL/$IMAGE"
    if ! ((ESSAI)); then
      attendu=$(wget -qO- "$IMAGE_URL/SHA512SUMS" | awk -v f="$IMAGE" '$2 == f {print $1}')
      echo "$attendu  $DOSSIER/$IMAGE.part" | sha512sum -c - || arret "image Debian corrompue"
    fi
    faire mv "$DOSSIER/$IMAGE.part" "$DOSSIER/$IMAGE"
  fi
  faire qm create "$MODELE" --name modele-debian13 --ostype l26 --machine q35 --bios ovmf \
    --efidisk0 "$STOCKAGE:1,efitype=4m" --cpu host --cores 2 --memory 2048 \
    --net0 "virtio,bridge=$PONT_LAN" --scsihw virtio-scsi-single --agent enabled=1 \
    --serial0 socket --vga serial0
  faire qm set "$MODELE" --scsi0 "$STOCKAGE:0,import-from=$DOSSIER/$IMAGE,discard=on,iothread=1,ssd=1"
  faire qm set "$MODELE" --ide2 "$STOCKAGE:cloudinit" --boot order=scsi0
  faire qm template "$MODELE"
}

# debian ID NOM DERNIER_OCTET COEURS MEMOIRE_MO DISQUE_GO
debian() {
  existe "$1" && { dire "$2 ($1) existe déjà, ignorée"; return; }
  dire "$2 ($1) : $RESEAU.$3"
  faire qm clone "$MODELE" "$1" --name "$2" --full
  faire qm resize "$1" scsi0 "${6}G"
  faire qm set "$1" --cores "$4" --memory "$5" --onboot 1 --ciuser "$UTILISATEUR" --sshkeys "$CLE_SSH" \
    --ipconfig0 "ip=$RESEAU.$3/24,gw=$RESEAU.1" --nameserver "$RESEAU.1"
}

windows() {
  existe "$1" && { dire "$2 ($1) existe déjà, ignorée"; return; }
  dire "$2 ($1) : coquille Windows Server 2025"
  faire qm create "$1" --name "$2" --ostype win11 --machine q35 --bios ovmf \
    --efidisk0 "$STOCKAGE:1,efitype=4m,pre-enrolled-keys=1" --tpmstate0 "$STOCKAGE:1,version=v2.0" \
    --cpu x86-64-v3 --cores 2 --memory 4096 --scsihw virtio-scsi-single \
    --scsi0 "$STOCKAGE:60,discard=on,iothread=1,ssd=1" --net0 "virtio,bridge=$PONT_LAN" \
    --agent enabled=1 --onboot 1
}

pare_feu() {
  existe "$1" && { dire "$2 ($1) existe déjà, ignorée"; return; }
  dire "$2 ($1) : coquille OPNsense, net0 = WAN et net1 = LAN"
  faire qm create "$1" --name "$2" --ostype other --machine q35 --bios ovmf \
    --efidisk0 "$STOCKAGE:1,efitype=4m,pre-enrolled-keys=0" --cpu host --cores 2 --memory 4096 \
    --scsihw virtio-scsi-single --scsi0 "$STOCKAGE:32,discard=on,iothread=1,ssd=1" \
    --net0 "virtio,bridge=$PONT_WAN" --net1 "virtio,bridge=$PONT_LAN" \
    --onboot 1 --startup order=1,up=60
}

creer_modele
pare_feu 101 fw01
windows  110 dc01
debian   120 dhcp01   20 1 1024 16
debian   130 docker01 30 4 8192 60
debian   140 panel01  40 2 2048 24
debian   141 node01   41 4 8192 80

dire "Terminé. Ajoutez les ISO à fw01 et dc01 (Hardware > Add > CD/DVD), puis installez fw01 en premier."
